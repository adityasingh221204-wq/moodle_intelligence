import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Download, Smartphone } from 'lucide-react'

import { Modal } from './ui'

export function AndroidModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [qr, setQr] = useState<string | null>(null)
  const [apk, setApk] = useState(false)
  const origin = typeof window === 'undefined' ? '' : window.location.origin

  useEffect(() => {
    if (!open || !origin) return
    QRCode.toDataURL(apk ? `${origin}/downloads/sit-intelligence.apk` : `${origin}/app`, {
      margin: 1,
      width: 320,
      color: { dark: '#0a0a0a', light: '#f2efe8' },
    })
      .then(setQr)
      .catch(() => setQr(null))
  }, [open, origin, apk])

  useEffect(() => {
    if (!open) return
    let active = true
    fetch('/downloads/sit-intelligence.apk', { method: 'HEAD' })
      .then((response) => active && setApk(response.ok))
      .catch(() => active && setApk(false))
    return () => {
      active = false
    }
  }, [open])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Take it to your phone"
      subtitle="Scan the code to download the Android app, or use the button. Install it, then sign in with your PRN."
      width="max-w-md"
    >
      <div className="flex flex-col items-center gap-5">
        <div className="rounded-2xl bg-white p-3">
          {qr ? <img src={qr} alt="QR code for the app" className="size-[190px]" /> : <div className="size-[190px] animate-pulse bg-neutral-200" />}
        </div>
        <p className="max-w-xs text-center font-mono text-[11px] break-all text-muted">
          {apk ? `${origin}/downloads/sit-intelligence.apk` : `${origin}/app`}
        </p>

        {apk ? (
          <a
            href="/downloads/sit-intelligence.apk"
            download
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#e03131] px-5 text-[13.5px] font-medium text-[#f2efe8]"
          >
            <Download className="size-4" /> Download the Android APK
          </a>
        ) : (
          <div className="w-full rounded-xl border border-white/10 bg-black/30 p-4 text-[11.5px] leading-relaxed text-muted">
            <p className="flex items-center gap-2 text-[12.5px] text-ink">
              <Smartphone className="size-4 text-[#f2efe8]" /> No APK is hosted on this deployment yet.
            </p>
            <p className="mt-2">
              I will not hand you a fake file. Build the real signed app from this codebase:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-black/60 p-3 font-mono text-[10.5px] leading-relaxed text-[#f2efe8]">{`npm i
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`}</pre>
            <p className="mt-2">
              Put the output <code className="font-mono text-[10.5px] text-body">app-debug.apk</code> in{' '}
              <code className="font-mono text-[10.5px] text-body">public/downloads/</code> and this button starts working.
            </p>
          </div>
        )}

        {apk ? (
          <div className="w-full rounded-xl border border-white/10 bg-black/30 p-4 text-[11.5px] leading-relaxed text-muted">
            <p className="flex items-center gap-2 text-[12.5px] text-ink">
              <Smartphone className="size-4 text-[#f2efe8]" /> Android 7.0 or newer, about 5 MB.
            </p>
            <p className="mt-2">
              Open the file on your phone and allow installs from this source when Android asks. Sign in with your
              PRN and Moodle password once. The app then opens your live deck.
            </p>
            <p className="mt-2">It needs an internet connection. Data always comes from the live Moodle session.</p>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

/* Made By Aditya Singh */
import { useEffect, useState } from 'react'
import { ArrowRight, KeyRound, Lock, ShieldCheck } from 'lucide-react'

import { api, ApiError } from '../lib/api'
import { Button, Field, Modal } from './ui'

export function AuthModal({
  open,
  onClose,
  onSignedIn,
}: {
  open: boolean
  onClose: () => void
  onSignedIn: () => void
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setBusy(false)
  }, [open])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.login(username, password)
      setPassword('')
      onSignedIn()
      onClose()
    } catch (caught) {
      const failure = caught as ApiError
      setError(failure.message)
      setCode(failure.code ?? null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Connect your Moodle"
      subtitle="Sign in once. The session is sealed in an encrypted cookie on your device; this app never stores your password in a database."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field
          label="PRN / Moodle username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          placeholder="Your college username"
          required
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          placeholder="Your Moodle password"
          required
        />
        {error ? (
          <div className="rounded-xl border border-[#e03131]/30 bg-[#e03131]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#f2efe8]">
            {error}
            {code === 'captcha' ? (
              <p className="mt-1.5 text-[#f2efe8]">
                Open lms.sitpune.edu.in in a browser, finish the CAPTCHA there, then try again here.
              </p>
            ) : null}
          </div>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !username || !password}>
          {busy ? 'Talking to lms.sitpune.edu.in…' : 'Sign in securely'}
          {busy ? null : <ArrowRight className="size-4" />}
        </Button>
      </form>

      <ul className="mt-5 space-y-2.5 border-t border-white/8 pt-5 text-[11.5px] leading-relaxed text-muted">
        <li className="flex gap-2.5">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-[#f2efe8]" />
          AES-256-GCM encrypted session cookie. HttpOnly, Secure, SameSite=Lax.
        </li>
        <li className="flex gap-2.5">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#f2efe8]" />
          Passwords are never logged, never written to storage, and never sent anywhere except your college portal.
        </li>
        <li className="flex gap-2.5">
          <KeyRound className="mt-0.5 size-3.5 shrink-0 text-[#f2efe8]" />
          You can revoke the session any time from the dashboard.
        </li>
      </ul>
    </Modal>
  )
}

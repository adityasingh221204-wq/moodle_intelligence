/* Made By Aditya Singh */
/*
  Small client hook for /version.json. Shared by About, YOU > App and version
  and the desktop You tab so the build date always comes from the live deploy.
  Made By Aditya Singh
*/
import { useEffect, useState } from 'react'

import type { VersionPayload } from './version'

declare const __BUILD_ID__: string

function ownBuild(): string {
  try {
    return typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'
  } catch {
    return 'dev'
  }
}

export function useVersionPayload(): VersionPayload | null {
  const [payload, setPayload] = useState<VersionPayload | null>(null)

  useEffect(() => {
    let alive = true
    fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<VersionPayload | null>) : null))
      .then((data) => {
        if (alive && data && typeof data.build === 'string') setPayload(data)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  return payload
}

export function buildIdOf(payload: VersionPayload | null): string {
  return payload?.build ?? ownBuild()
}

export function buildDateLabel(payload: VersionPayload | null): string {
  const builtOn = payload?.date ? new Date(payload.date) : null
  return builtOn && !Number.isNaN(builtOn.getTime())
    ? builtOn.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'
}

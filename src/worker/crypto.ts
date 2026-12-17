/* Made By Aditya Singh */
/*
  AES-256-GCM vault for the Moodle credentials and session cookie.

  The whole credential object lives in ONE encrypted, HttpOnly, Secure cookie.
  Nothing is written to a database or a log, so a stolen backup cannot leak a
  password. GCM authenticates the ciphertext, so a tampered cookie fails to
  decrypt instead of returning garbage.
*/

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const normalised = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalised + '='.repeat((4 - (normalised.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function randomToken(bytes = 32): string {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  return toBase64Url(buf)
}

async function importKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret))
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

/**
 * The key comes from the VAULT_KEY secret. Without one we derive a stable
 * fallback so the app still runs, and the API reports `vault: "fallback"` so
 * the UI can tell the owner to set a real secret. Set VAULT_KEY in production.
 */
export async function vaultKey(env: { VAULT_KEY?: string }): Promise<{ key: CryptoKey; mode: 'secret' | 'fallback' }> {
  if (env.VAULT_KEY && env.VAULT_KEY.length >= 16) {
    return { key: await importKey(env.VAULT_KEY), mode: 'secret' }
  }
  return { key: await importKey('sip-suite-fallback-vault-key-change-me'), mode: 'fallback' }
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<string> {
  const iv = new Uint8Array(12)
  crypto.getRandomValues(iv)
  const plaintext = encoder.encode(JSON.stringify(value))
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  return `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipher))}`
}

export async function decryptJson<T>(key: CryptoKey, token: string): Promise<T | null> {
  try {
    const [ivPart, dataPart] = token.split('.')
    if (!ivPart || !dataPart) return null
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64Url(ivPart) },
      key,
      fromBase64Url(dataPart),
    )
    return JSON.parse(decoder.decode(plain)) as T
  } catch {
    return null
  }
}

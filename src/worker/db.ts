/* Made By Aditya Singh */
/*
  Postgres access for this Worker.

  `pg` is a Node library, so it belongs in server code only: never import this
  module from a React component. The connection string is never written into
  source. Locally it comes from the git-ignored .env; when deployed it comes
  from the DATABASE_URL secret.

  One client per call, not one pool for the isolate: a Worker may not carry a
  socket from one request into the next one, so a shared pool would hang the
  second request. Each call opens a client, does its work and closes it. The
  queries themselves stay in alerts.ts.
*/
import { Client } from 'pg'

/** The connection string is missing or unusable: answer 503, not 500. */
export class DatabaseUnavailable extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DatabaseUnavailable'
  }
}

function fromProcess(): string | undefined {
  try {
    return typeof process === 'undefined' ? undefined : process.env.DATABASE_URL
  } catch {
    return undefined
  }
}

/** Neon and any URL with sslmode=require needs TLS. Local Postgres does not. */
export function needsSsl(url: string): boolean {
  return /(\?|&)sslmode=(require|verify-ca|verify-full|prefer)/i.test(url) || /\.neon\.tech(?=[:/]|$)/i.test(url)
}

/** Connection options for pg: keep the URL, add TLS when the host needs it. */
export function clientOptions(url: string): { ssl?: { rejectUnauthorized: boolean } } {
  return needsSsl(url) ? { ssl: { rejectUnauthorized: false } } : {}
}

/** process.env first (Node, Vite dev), then the Worker binding. */
export function connectionString(binding?: string): string {
  const url = (fromProcess() ?? binding ?? '').trim()
  if (!url) {
    throw new DatabaseUnavailable(
      'DATABASE_URL is not set. Put it in .env for local runs, or add it with `npx wrangler secret put DATABASE_URL`.',
    )
  }
  return url
}

export async function withAlertsClient<T>(
  binding: string | undefined,
  run: (client: Client) => Promise<T>,
): Promise<T> {
  const url = connectionString(binding)
  const client = new Client({
    connectionString: url,
    ...clientOptions(url),
    connectionTimeoutMillis: 15_000,
    query_timeout: 15_000,
  })
  await client.connect()
  try {
    return await run(client)
  } finally {
    await client.end().catch(() => undefined)
  }
}

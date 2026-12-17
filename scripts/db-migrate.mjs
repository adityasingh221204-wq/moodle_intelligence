/* Made By Aditya Singh */
// Applies every db/migrations/*.sql file in name order, then reports what it
// found. Additive only: a migration creates, it never drops or truncates.
//
//   node --env-file=.env scripts/db-migrate.mjs
import { readdirSync, readFileSync } from 'node:fs'
import { Pool } from 'pg'

const url = (process.env.DATABASE_URL ?? '').trim()
if (!url) {
  console.error('DATABASE_URL is not set. Put it in .env (see .env.example) and run again.')
  process.exit(1)
}

const dir = new URL('../db/migrations/', import.meta.url)
const files = readdirSync(dir)
  .filter((name) => name.endsWith('.sql'))
  .sort()

if (files.length === 0) {
  console.error(`No .sql files in ${dir.pathname}`)
  process.exit(1)
}

// Neon and sslmode=require URLs need TLS. Local Postgres does not.
const needsSsl = /(\?|&)sslmode=(require|verify-ca|verify-full|prefer)/i.test(url) || /\.neon\.tech(?=[:/]|$)/i.test(url)
const pool = new Pool({ connectionString: url, max: 1, ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}) })
try {
  for (const file of files) {
    const sql = readFileSync(new URL(file, dir), 'utf8')
    await pool.query(sql)
    console.log(`applied ${file}`)
  }
  const { rows } = await pool.query(
    `select count(*)::int as tables
       from information_schema.tables
      where table_schema = 'public' and table_name in ('alerts', 'attendance_cache', 'file_cache')`,
  )
  console.log(`alerts + attendance + files tables: ${rows[0].tables}`)
} finally {
  await pool.end()
}

-- Last good Moodle attendance, one row per user (PRN).
-- Applied in name order by scripts/db-migrate.mjs. Safe to run again.
create table if not exists attendance_cache (
  username text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null,
  updated_at timestamptz not null default now()
);

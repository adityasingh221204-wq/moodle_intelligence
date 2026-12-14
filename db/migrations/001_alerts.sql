-- The notification centre: one row per alert the snapshot diff raised.
-- Applied in name order by scripts/db-migrate.mjs. Safe to run again.
create table if not exists alerts (
  id text primary key,
  kind text not null,
  title text not null,
  body text not null default '',
  url text not null default '',
  course_name text not null default '',
  happened_at timestamptz not null,
  "read" boolean not null default false,
  seen_at timestamptz not null default now()
);

create index if not exists alerts_happened_at_idx on alerts (happened_at desc);

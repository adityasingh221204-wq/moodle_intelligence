-- Made By Aditya Singh
-- Server-side cache of real Moodle course files downloaded through /api/files/fetch.
-- Bytes are stored once per user and source URL so a second open does not hit Moodle.
-- data is base64 text so the same code works on Cloudflare Workers and Vercel.

create table if not exists file_cache (
  username text not null,
  cache_key text not null,
  filename text not null,
  content_type text not null,
  size integer not null,
  data text not null,
  fetched_at timestamptz not null default now(),
  primary key (username, cache_key)
);

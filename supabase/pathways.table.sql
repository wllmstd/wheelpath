-- WheelPath: pedestrian pathway information (BP 344 assessment).
-- Run supabase/pathways.sql once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
create table if not exists public.pathways (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  type         text not null check (type in ('walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing', 'stairs')),
  line         jsonb not null,                        -- [[lng, lat], ...]
  data         jsonb not null default '{}'::jsonb,    -- measurements; a missing key means "not recorded"
  notes        text,
  surveyed_on  date,
  surveyed_by  text,
  updated_at   timestamptz not null default now(),
  updated_by   text
);
alter table public.pathways enable row level security;   -- only the WheelPath server reads and writes
grant usage on schema public to service_role;
grant all on table public.pathways to service_role;
